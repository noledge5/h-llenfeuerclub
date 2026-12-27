import '@xyflow/react/dist/style.css';
import { BackgroundVariant, Background, EdgeLabelRenderer, type Edge, type EdgeProps, Handle, MiniMap, type Node, type NodeChangeset, type NodeProps, NodeToolbar, type OnConnectEnd, Panel as Corner, Position, ReactFlow, ReactFlowProvider, SelectionMode, useInternalNode, useReactFlow, useViewport, type InternalNode } from '@xyflow/react';
import { memo, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useCampaign, useSetting } from '@/core/hooks';
import { navigate } from '@/core/router';
import { toast } from '@/core/store';
import type { Id, SceneType } from '@/core/types';
import { Button, ConfirmButton, EmptyState, Field, IconButton, SearchInput, TextInput } from '@/ui';
import Undo from '~icons/lucide/undo-2';
import Redo from '~icons/lucide/redo-2';
import Fit from '~icons/lucide/maximize';
import Order from '~icons/lucide/workflow';
import Plus from '~icons/lucide/plus';
import Play from '~icons/lucide/play';
import Pencil from '~icons/lucide/pencil';
import Copy from '~icons/lucide/copy';
import Paste from '~icons/lucide/clipboard-paste';
import Box from '~icons/lucide/square-dashed-mouse-pointer';
import Check from '~icons/lucide/check';
import Close from '~icons/lucide/x';
import Lens from '~icons/game-icons/magnifying-glass';
import Trash from '~icons/game-icons/trash-can';
import Clock from '~icons/game-icons/sundial';
import Flag from '~icons/game-icons/position-marker';
import Star from '~icons/game-icons/star-swirl';
import { addScene, arrange, connect, copyScenes, dropDue, DUE_KEY, type Due, editEdge, hasClip, historyOf, moveScenes, pasteScenes, playHref, redo, removeParts, setType, undo } from './data';
import { Emblem, STATE_NAMES, TYPE_LIST, TYPES } from './Emblem';
import { type Adventure, checkStory, NODE_W, type Scene, sceneState, type SceneState } from './logic';

type SNode = Node<{ scene: Scene; state: SceneState; start: boolean; hit?: boolean; warn?: string }, 'szene'>;
type SEdge = Edge<{ label?: string; condition?: string; walked: boolean; n: number }, 'weg'>;
const EMBLEM = 96, R = 56;

const SceneNode = memo(function SceneNode({ data, selected }: NodeProps<SNode>) {
  const s = data.scene;
  return <div className="ab-knoten" data-stand={data.state} data-gewaehlt={selected || undefined} data-treffer={data.hit === undefined ? undefined : data.hit ? 'ja' : 'nein'} style={{ '--art': TYPES[s.data.type]?.color } as React.CSSProperties}>
    <Emblem type={s.data.type} state={data.state} image={s.image} size={EMBLEM} />
    {data.state === 'erledigt' && <span className="ab-haken"><Check aria-hidden /></span>}
    {data.start && <span className="ab-start"><Flag aria-hidden />Start</span>}
    {s.data.trigger && <span className="ab-uhr" title="Kommt von selbst"><Clock aria-hidden /></span>}
    <b>{s.name}</b>
    <small>{data.warn ?? `${TYPES[s.data.type]?.name}, ${STATE_NAMES[data.state]}`}</small>
    <Handle type="target" position={Position.Left} className="ab-ziel" isConnectableStart={false} />
    <Handle type="source" position={Position.Right} className="ab-quelle" title="Ziehen: verbinden oder neue Szene" />
  </div>;
});

const centre = (n: InternalNode) => ({ x: n.internals.positionAbsolute.x + (n.measured.width ?? NODE_W) / 2, y: n.internals.positionAbsolute.y + EMBLEM / 2 });
type P = { x: number; y: number };
/** Curved line from rim to rim, like the lines of a star map. */
function curve(a: P, b: P, bend: number, trimEnd = R + 10) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, k = Math.min(70, len * 0.13) * bend;
  const c = { x: (a.x + b.x) / 2 - (dy / len) * k, y: (a.y + b.y) / 2 + (dx / len) * k };
  const cut = (p: P, r: number) => { const l = Math.hypot(c.x - p.x, c.y - p.y) || 1; return { x: p.x + ((c.x - p.x) / l) * r, y: p.y + ((c.y - p.y) / l) * r }; };
  const s = cut(a, Math.min(R, len / 3)), e = cut(b, Math.min(trimEnd, len / 3));
  return { d: `M${s.x} ${s.y}Q${c.x} ${c.y} ${e.x} ${e.y}`, mid: { x: s.x / 4 + c.x / 2 + e.x / 4, y: s.y / 4 + c.y / 2 + e.y / 4 }, end: e, turn: (Math.atan2(e.y - c.y, e.x - c.x) * 180) / Math.PI };
}
const StoryEdge = memo(function StoryEdge({ id, source, target, data, selected }: EdgeProps<SEdge>) {
  const a = useInternalNode(source), b = useInternalNode(target), rf = useReactFlow();
  if (!a || !b) return null;
  const { d, mid, end, turn } = curve(centre(a), centre(b), 1), text = data?.label || (data?.condition ? 'Weiter' : '');
  return <g className="ab-weg" data-gegangen={data?.walked || undefined} data-gewaehlt={selected || undefined}>
    <path d={d} className="ab-griff" /><path d={d} className="ab-schein" /><path d={d} className="ab-linie react-flow__edge-path" />
    <path d="M-9 -7L5 0L-9 7L-5 0Z" className="ab-spitze" transform={`translate(${end.x} ${end.y}) rotate(${turn})`} />
    {(text || selected) && <EdgeLabelRenderer><button type="button" className="ab-schild nodrag nopan" data-gewaehlt={selected || undefined} data-gegangen={data?.walked || undefined} style={{ transform: `translate(-50%, -50%) translate(${mid.x}px, ${mid.y}px)` }} onClick={() => rf.setEdges((es) => es.map((e) => ({ ...e, selected: e.id === id })))}>{text || 'Wahl benennen'}{data?.condition && <i>nur wenn: {data.condition}</i>}</button></EdgeLabelRenderer>}
  </g>;
});
const nodeTypes = { szene: SceneNode }, edgeTypes = { weg: StoryEdge };

/** Two layers of stars that move slower than the board, and an old astrolabe. */
function Sky() {
  const { x, y, zoom } = useViewport();
  return <div className="ab-himmel" aria-hidden style={{ '--hx': `${x}px`, '--hy': `${y}px`, '--zoom': zoom } as React.CSSProperties}>
    <svg viewBox="-500 -500 1000 1000">{[470, 452, 340, 332, 210].map((r) => <circle key={r} r={r} />)}{Array.from({ length: 72 }, (_, i) => <path key={i} d={`M0 ${i % 6 ? -458 : -470}V-446`} transform={`rotate(${i * 5})`} />)}{Array.from({ length: 12 }, (_, i) => <path key={`l${i}`} d="M0 -332V-210" transform={`rotate(${i * 30})`} />)}<path d="M0 -340L294 170L-294 170ZM0 340L294 -170L-294 -170Z" /></svg>
  </div>;
}
const typing = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest('input, textarea, select, [contenteditable]');
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Board(p: { adventure: Adventure; scenes: Scene[]; openId?: Id; onOpen: (id: Id) => void; onTree: () => void }) { return <ReactFlowProvider><Inner {...p} /></ReactFlowProvider>; }

function Inner({ adventure: a, scenes, openId, onOpen, onTree }: { adventure: Adventure; scenes: Scene[]; openId?: Id; onOpen: (id: Id) => void; onTree: () => void }) {
  const rf = useReactFlow<SNode, SEdge>(), campaign = useCampaign(), running = campaign?.data.currentSceneId as Id | undefined;
  const [nodes, setNodes] = useState<SNode[]>([]), [picked, setPicked] = useState<Id | null>(null), [q, setQ] = useState(''), [boxMode, setBox] = useState(false), [showCheck, setCheck] = useState(false);
  const [due] = useSetting<Due[]>(DUE_KEY(a.campaignId), []);
  const hist = historyOf(a.id);
  useSyncExternalStore(hist.subscribe, () => hist.version);
  const check = useMemo(() => checkStory(scenes, a.data.startId), [scenes, a.data.startId]);
  const problems = check.unreachable.length + check.deadEnds.length + (check.noEnding ? 1 : 0);
  const now = useRef({ nodes, scenes, a }); now.current = { nodes, scenes, a };
  const pending = useRef<any>(0), select = useRef<Set<Id>>(new Set()), goal = useRef(new Map<Id, P>()), frame = useRef(0), centred = useRef('');

  // the database is the truth, the board only glides towards it
  useEffect(() => {
    const s = q.trim().toLowerCase(), hit = (x: Scene) => (s ? [x.name, x.data.readAloud, x.body, x.secret].some((t) => t?.toLowerCase().includes(s)) : undefined);
    const old = new Map(now.current.nodes.map((n) => [n.id, n])), glide = !calm();
    const choose = select.current; select.current = new Set();
    goal.current.clear();
    setNodes(scenes.map((x) => {
      const n = old.get(x.id), to = { x: x.data.x, y: x.data.y };
      let position = to;
      if (n && (n.dragging || pending.current)) position = n.position;
      else if (n && glide && (Math.abs(n.position.x - to.x) > 1 || Math.abs(n.position.y - to.y) > 1)) { position = n.position; goal.current.set(x.id, to); }
      return { ...n, id: x.id, type: 'szene', position, width: NODE_W, selected: choose.size ? choose.has(x.id) : (n?.selected ?? false), ariaLabel: `${TYPES[x.data.type]?.name}: ${x.name}`, data: { scene: x, state: sceneState(x, running), start: check.start?.id === x.id, hit: hit(x), warn: showCheck ? (check.unreachable.includes(x) ? 'nicht erreichbar' : check.deadEnds.includes(x) ? 'Sackgasse' : undefined) : undefined } } as SNode;
    }));
    cancelAnimationFrame(frame.current);
    if (goal.current.size) {
      const from = new Map([...goal.current.keys()].map((id) => [id, old.get(id)!.position])), t0 = performance.now(), to = new Map(goal.current);
      const step = (t: number) => { const k = Math.min(1, (t - t0) / 420), e = 1 - (1 - k) ** 3; setNodes((ns) => ns.map((n) => { const g = to.get(n.id), f = from.get(n.id); return g && f && !n.dragging ? { ...n, position: { x: f.x + (g.x - f.x) * e, y: f.y + (g.y - f.y) * e } } : n; })); if (k < 1) frame.current = requestAnimationFrame(step); };
      frame.current = requestAnimationFrame(step);
    }
  }, [scenes, running, q, check, showCheck]);
  useEffect(() => () => { cancelAnimationFrame(frame.current); clearTimeout(pending.current); }, []);

  const [chosenEdge, setChosenEdge] = useState<Id | null>(null);
  const edges = useMemo<SEdge[]>(() => { const ids = new Set(scenes.map((s) => s.id)); return scenes.flatMap((s) => s.data.next.filter((n) => ids.has(n.to)).map((n, i) => ({ id: n.id, type: 'weg' as const, source: s.id, target: n.to, selected: n.id === chosenEdge, data: { label: n.label, condition: n.condition, walked: !!s.data.done && s.data.chosen === n.id, n: i } }))); }, [scenes, chosenEdge]);
  const edge = edges.find((e) => e.id === chosenEdge);

  const persist = useCallback(() => {
    pending.current = 0;
    const { nodes, scenes, a } = now.current, at = new Map(scenes.map((s) => [s.id, s]));
    const moved = nodes.filter((n) => { const s = at.get(n.id); return s && (Math.round(n.position.x) !== Math.round(s.data.x) || Math.round(n.position.y) !== Math.round(s.data.y)); });
    if (moved.length) void moveScenes(a.id, moved.map((n) => ({ id: n.id, ...n.position })));
  }, []);
  const onNodesChange = useCallback((c: NodeChangeset<SNode>) => {
    let moved = false;
    for (const x of c) if (x.type === 'position' && x.position && !x.dragging) moved = true;
    setNodes((n) => c.applyTo(n));
    if (moved) { clearTimeout(pending.current); pending.current = setTimeout(persist, 180); }
  }, [persist]);

  const chosen = nodes.filter((n) => n.selected), one = chosen.length === 1 ? chosen[0] : undefined;
  const middle = () => { const r = document.querySelector('.ab-brett')!.getBoundingClientRect(); return rf.screenToFlowPosition({ x: r.left + r.width / 2, y: r.top + r.height / 2 }); };
  const create = async (type: SceneType, from?: Scene) => {
    const n = from ? { x: from.data.x + NODE_W + 110, y: from.data.y + from.data.next.length * 200 } : (() => { const m = middle(); return { x: m.x - NODE_W / 2, y: m.y - EMBLEM / 2 }; })();
    while (scenes.some((s) => Math.abs(s.data.x - n.x) < 150 && Math.abs(s.data.y - n.y) < 130)) n.y += 190;
    const id = await addScene(a, { type, ...n, from: from?.id });
    select.current = new Set([id]); onOpen(id);
  };
  const paste = async (dup = false) => { if (dup) await copyScenes(chosen.map((n) => n.id)); const ids = await pasteScenes(a); select.current = new Set(ids); if (ids.length) setNodes((ns) => ns.map((n) => ({ ...n, selected: ids.includes(n.id) }))); };
  const remove = () => { const ids = chosen.map((n) => n.id); if (ids.length || edge) void removeParts(a.id, ids, edge && !ids.length ? [{ from: edge.source, id: edge.id }] : []); setChosenEdge(null); };
  const onConnectEnd: OnConnectEnd = (e, state) => {
    if (state.toNode || !state.fromNode || !('from' in state) || !state.from) return;
    const t = 'changedTouches' in e ? e.changedTouches[0] : e, at = rf.screenToFlowPosition({ x: t.clientX, y: t.clientY });
    if (Math.hypot(at.x - state.from.x, at.y - state.from.y) < 90) return;
    void addScene(a, { x: at.x - NODE_W / 2, y: at.y - EMBLEM / 2, from: state.fromNode.id }).then((id) => { select.current = new Set([id]); onOpen(id); });
  };
  const show = (id: Id) => { const s = scenes.find((x) => x.id === id); if (!s) return; setNodes((ns) => ns.map((n) => ({ ...n, selected: n.id === id }))); void rf.setCenter(s.data.x + NODE_W / 2, s.data.y + 80, { zoom: Math.max(0.9, rf.getZoom()), duration: calm() ? 0 : 400 }); };
  const jump = useRef(0);
  const nextHit = () => { const hits = nodes.filter((n) => n.data.hit); if (hits.length) show(hits[jump.current++ % hits.length].id); else toast('Keine Szene gefunden.'); };

  // keys: undo, redo, copy, paste, duplicate, select all, delete, edit
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    if (typing(e.target) || document.querySelector('.dialog')) return;
    const k = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey, run = (f: () => void) => { e.preventDefault(); f(); };
    if (cmd && k === 'z') run(() => void (e.shiftKey ? redo(a.id) : undo(a.id)));
    else if (cmd && k === 'y') run(() => void redo(a.id));
    else if (cmd && k === 'c' && chosen.length && !getSelection()?.toString()) run(() => void copyScenes(chosen.map((n) => n.id)).then((n) => toast(`${n} ${n === 1 ? 'Szene' : 'Szenen'} kopiert.`)));
    else if (cmd && k === 'v' && hasClip()) run(() => void paste());
    else if (cmd && k === 'd' && chosen.length) run(() => void paste(true));
    else if (cmd && k === 'a') run(() => setNodes((ns) => ns.map((n) => ({ ...n, selected: true }))));
    else if ((k === 'delete' || k === 'backspace') && (chosen.length || edge)) run(remove);
    else if (k === 'e' && !cmd && one) run(() => onOpen(one.id));
  };
  useEffect(() => { const f = (e: KeyboardEvent) => keys.current(e); addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  // a scene opened by a link is brought into view once
  useEffect(() => { if (openId && nodes.length && centred.current !== openId) { centred.current = openId; if (scenes.length > 1) setTimeout(() => { const s = now.current.scenes.find((x) => x.id === openId); const wide = innerWidth > 1000; if (s) void rf.setCenter(s.data.x + NODE_W / 2 + (wide ? 280 / rf.getZoom() : 0), s.data.y + 80, { zoom: rf.getZoom(), duration: calm() ? 0 : 350 }); }, 60); } if (!openId) centred.current = ''; }, [openId, nodes.length, scenes.length, rf]);

  const events = due.map((d) => ({ d, s: scenes.find((s) => s.id === d.sceneId) })).filter((x) => x.s && !x.s.data.done);
  return <div className="ab-brett" data-kiste={boxMode || undefined}>
    <ReactFlow<SNode, SEdge> nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} onNodesChange={onNodesChange}
      onEdgesChange={(c) => { for (const x of c) { if (x.type === 'select' && x.selected) setChosenEdge(x.id); else if (x.type === 'replace' && x.item.selected) setChosenEdge(x.item.id); else if (x.type === 'select' && x.id === chosenEdge) setChosenEdge(null); } }}
      onConnect={(c) => { if (c.source !== c.target) void connect(a.id, c.source, c.target); }} onConnectEnd={onConnectEnd} isValidConnection={(c) => c.source !== c.target}
      onNodeDoubleClick={(_, n) => onOpen(n.id)} onPaneClick={() => setChosenEdge(null)} onNodeClick={() => setChosenEdge(null)}
      connectionRadius={86} deleteKeyCode={null} selectionMode={SelectionMode.Partial} panOnDrag={!boxMode} selectionOnDrag={boxMode} zoomOnDoubleClick={false} minZoom={0.2} maxZoom={1.6} fitView fitViewOptions={{ padding: 0.16, maxZoom: 1 }} forceColorMode="dark" proOptions={{ hideAttribution: false }}
      connectionLineStyle={{ stroke: 'var(--glut)', strokeWidth: 3, strokeDasharray: '2 9', strokeLinecap: 'round' }}>
      <Sky />
      <Background variant={BackgroundVariant.Dots} gap={46} size={1.4} color="rgba(229,189,104,.13)" bgColor="transparent" />
      <MiniMap<SNode> className="ab-karte" pannable zoomable ariaLabel="Übersicht" position="bottom-right" nodeBorderRadius={60} nodeColor={(n) => TYPES[n.data.scene.data.type]?.color} maskColor="rgba(8,5,16,.66)" maskStrokeColor="var(--gold)" bgColor="var(--nacht-1)" width={190} height={120} />
      {one && !openId && <NodeToolbar nodeId={one.id} isVisible position={Position.Bottom} offset={8} className="ab-leiste">
        <Button size="klein" variant="haupt" icon={Pencil} onClick={() => onOpen(one.id)}>Bearbeiten</Button>
        <Button size="klein" icon={Play} onClick={() => navigate(playHref(one.id))}>Spielen</Button>
        <IconButton size="klein" icon={Plus} label="Folgeszene" onClick={() => void create('szene', one.data.scene)} />
        <IconButton size="klein" icon={Copy} label="Verdoppeln (Strg D)" onClick={() => void paste(true)} />
        <IconButton size="klein" icon={Trash} label="Löschen (Entf)" onClick={remove} />
      </NodeToolbar>}
      <Corner position="top-left" className="ab-oben">
        <Button className="ab-nur-klein" size="klein" onClick={onTree}>Aufbau</Button>
        <div className="ab-gruppe"><IconButton size="klein" icon={Undo} label={hist.past.length ? `Rückgängig: ${hist.past.at(-1)!.label} (Strg Z)` : 'Rückgängig (Strg Z)'} disabled={!hist.past.length} onClick={() => void undo(a.id)} /><IconButton size="klein" icon={Redo} label={hist.future.length ? `Wiederholen: ${hist.future.at(-1)!.label} (Strg Y)` : 'Wiederholen (Strg Y)'} disabled={!hist.future.length} onClick={() => void redo(a.id)} /></div>
        <div className="ab-gruppe"><IconButton size="klein" icon={Fit} label="Alles zeigen" onClick={() => void rf.fitView({ padding: 0.16, maxZoom: 1, duration: calm() ? 0 : 400 })} /><IconButton size="klein" icon={Order} label="Automatisch anordnen" disabled={scenes.length < 2} onClick={() => void arrange(a.id).then(() => setTimeout(() => void rf.fitView({ padding: 0.16, maxZoom: 1, duration: calm() ? 0 : 400 }), 460))} /><IconButton size="klein" icon={Box} pressed={boxMode} label="Mehrere mit Rahmen auswählen (Umschalt ziehen)" onClick={() => setBox(!boxMode)} />{hasClip() && <IconButton size="klein" icon={Paste} label="Einfügen (Strg V)" onClick={() => void paste()} />}</div>
        <div className="ab-suche" onKeyDown={(e) => { if (e.key === 'Enter') nextHit(); }}><SearchInput value={q} onChange={(v) => { jump.current = 0; setQ(v); }} placeholder="Szene suchen" /></div>
        <Button size="klein" className={problems ? 'ab-warnt' : ''} icon={Lens} pressed={showCheck} onClick={() => setCheck(!showCheck)}>{problems ? `${problems} ${problems === 1 ? 'Hinweis' : 'Hinweise'}` : 'Alles verbunden'}</Button>
      </Corner>
      {(showCheck || !!events.length) && <Corner position="top-right" className="ab-rechts">
        {!!events.length && <section className="tafel ab-faellig"><h4><Clock aria-hidden />Fällige Ereignisse</h4>{events.map(({ d, s }) => <div key={d.id}><button type="button" className="eintrag" onClick={() => navigate(playHref(s!.id))}><Emblem type={s!.data.type} size={38} /><div><b>{s!.name}</b><small>{d.why}</small></div></button><IconButton size="klein" icon={Close} label="Ablegen" onClick={() => void dropDue(a.campaignId!, s!.id)} /></div>)}</section>}
        {showCheck && <section className="tafel ab-pruefung">
          {check.unreachable.length > 0 && <><h4>Diese Szenen sind nicht erreichbar</h4>{check.unreachable.map((s) => <button key={s.id} type="button" className="verweis" onClick={() => show(s.id)}>{s.name}</button>)}</>}
          {check.deadEnds.length > 0 && <><h4>Sackgassen</h4><p className="leise">Von hier führt kein Weg weiter, und die Szene ist kein Ende.</p>{check.deadEnds.map((s) => <button key={s.id} type="button" className="verweis" onClick={() => show(s.id)}>{s.name}</button>)}</>}
          {check.noEnding && <><h4>Kein Ende</h4><p className="leise">Gib mindestens einer Szene die Art „Ende“.</p></>}
          {!problems && <p>Jede Szene ist erreichbar, und jeder Weg führt zu einem Ende{check.endings.length > 1 ? `. Es gibt ${check.endings.length} verschiedene` : ''}.</p>}
        </section>}
      </Corner>}
      <Corner position="bottom-center" className="ab-unten">
        {edge ? <div className="tafel ab-wahl" key={edge.id}><Field label="Wahl der Gruppe"><TextInput autoFocus value={edge.data?.label} placeholder="Zum Beispiel: Dem Wirt vertrauen" onChange={(label) => void editEdge(a.id, edge.source, edge.id, { label })} /></Field><Field label="Nur wenn"><TextInput value={edge.data?.condition} placeholder="Voraussetzung, sonst leer" onChange={(condition) => void editEdge(a.id, edge.source, edge.id, { condition })} /></Field><ConfirmButton onConfirm={() => { setChosenEdge(null); void removeParts(a.id, [], [{ from: edge.source, id: edge.id }]); }}>Lösen</ConfirmButton></div>
          : chosen.length > 1 ? <div className="tafel ab-viele"><b>{chosen.length} Szenen gewählt</b><Button size="klein" icon={Copy} onClick={() => void paste(true)}>Verdoppeln</Button>{TYPE_LIST.map((t) => <button key={t} type="button" className="ab-art" title={`Alle als ${TYPES[t].name}`} aria-label={`Alle als ${TYPES[t].name}`} onClick={() => void setType(a.id, chosen.map((n) => n.id), t)}><Emblem type={t} size={34} /></button>)}<ConfirmButton size="klein" onConfirm={remove}>Löschen</ConfirmButton></div>
          : <div className="tafel ab-neu" role="group" aria-label="Neue Szene anlegen">{TYPE_LIST.map((t) => <button key={t} type="button" className="ab-art" title={TYPES[t].hint} onClick={() => void create(t, one?.data.scene)}><Emblem type={t} size={44} /><span>{TYPES[t].name}</span></button>)}</div>}
      </Corner>
    </ReactFlow>
    {!scenes.length && <div className="ab-leer"><EmptyState icon={Star} title="Der Himmel ist noch leer" action={<Button variant="haupt" icon={Plus} onClick={() => void create('szene')}>Erste Szene anlegen</Button>}>Jede Szene ist ein Stern. Ziehe an der Glut rechts neben einem Stern, um den nächsten zu verbinden.</EmptyState></div>}
    {picked && <span hidden onClick={() => setPicked(null)} />}
  </div>;
}
