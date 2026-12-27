import { useEffect, useMemo, useRef, useState } from 'react';
import { assetUrl } from '@/core/assets';
import { peekEntity } from '@/core/store';
import type { Entity, Id, Kind } from '@/core/types';
import { EmptyState, EntityChip, EntityPicker, IconButton, kindInfo, LinkButton, Segmented } from '@/ui';
import Fit from '~icons/lucide/maximize';
import ZoomIn from '~icons/lucide/zoom-in';
import ZoomOut from '~icons/lucide/zoom-out';
import Web from '~icons/game-icons/spider-web';
import { viewHref } from './actions';
import { bounds, buildGraph, GRAPH_KINDS, type GNode, type Graph, neighbours, nodeRadius, settle, step } from './graph';

const VAR: Partial<Record<Kind, string>> = { place: '--gruenspan', npc: '--gold', faction: '--blut', lore: '--amethyst', quest: '--glut', event: '--arkan', character: '--text' };

/** Everything that hangs together, drawn on one canvas. Drag nodes, zoom with wheel or two fingers, tap for the quick look. */
export default function Network({ all, focus }: { all: Entity<any>[]; focus?: Id }) {
  const canvas = useRef<HTMLCanvasElement>(null), icons = useRef<HTMLDivElement>(null);
  const [off, setOff] = useState<Kind[]>([]), [depth, setDepth] = useState<'1' | '2' | '3'>('2');
  const kinds = GRAPH_KINDS.filter((k) => all.some((e) => e.kind === k));
  // rebuild only when names or connections change, not on every keystroke in a text
  const list = useMemo(() => all.filter((e) => kinds.includes(e.kind) && !off.includes(e.kind)), [all, off, kinds.join()]);
  const full = useMemo(() => buildGraph(list), [list]);
  const sign = full.nodes.map((n) => n.id + n.name).sort().join() + full.edges.map((e) => e.a + e.b + e.rel).sort().join();
  const known = useRef(new Map<Id, { x: number; y: number }>());
  const graph = useMemo<Graph>(() => {
    let g = full;
    if (focus && full.nodes.some((n) => n.id === focus)) { const near = neighbours(full, focus, Number(depth)); g = { nodes: full.nodes.filter((n) => near.has(n.id)), edges: full.edges.filter((e) => near.has(e.a) && near.has(e.b)) }; }
    g = { nodes: g.nodes.slice(0, 500), edges: g.edges }; const ids = new Set(g.nodes.map((n) => n.id)); g.edges = g.edges.filter((e) => ids.has(e.a) && ids.has(e.b));
    let old = 0; for (const n of g.nodes) { const p = known.current.get(n.id); if (p) { n.x = p.x; n.y = p.y; old++; } }
    return settle(g, old > g.nodes.length * 0.7 ? 60 : g.nodes.length > 250 ? 140 : 280);
  }, [sign, focus, depth]);
  const pictures = useRef(new Map<string, HTMLImageElement>());
  const view = useRef({ x: 0, y: 0, k: 1 }), heat = useRef(0), raf = useRef(0), hover = useRef<Id | null>(null), size = useRef({ w: 800, h: 600 });
  const paint = useRef<() => void>(() => {}), fit = useRef<() => void>(() => {});
  const chosen = all.find((e) => e.id === focus);

  useEffect(() => {
    const cv = canvas.current!; if (!cv) return;
    const c = cv.getContext('2d')!, css = getComputedStyle(cv), col = (v: string) => css.getPropertyValue(v).trim() || '#fff';
    const colors = Object.fromEntries(GRAPH_KINDS.map((k) => [k, col(VAR[k]!)])), text = col('--text'), bg = col('--nacht-1'), line = col('--gold'), quiet = col('--text-3');
    const at = new Map(graph.nodes.map((n) => [n.id, n]));
    const near = new Map<Id, Set<Id>>(); for (const e of graph.edges) { near.set(e.a, (near.get(e.a) ?? new Set()).add(e.b)); near.set(e.b, (near.get(e.b) ?? new Set()).add(e.a)); }
    const load = (key: string, src: string) => { if (pictures.current.has(key)) return; const i = new Image(); i.onload = () => paint.current(); i.src = src; pictures.current.set(key, i); };
    icons.current?.querySelectorAll<SVGElement>('[data-k]').forEach((box) => { const svg = box.querySelector('svg'); if (!svg) return; const k = box.dataset.k as Kind; const copy = svg.cloneNode(true) as SVGElement; copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); copy.setAttribute('width', '64'); copy.setAttribute('height', '64'); copy.style.color = colors[k]; load(`i:${k}:${colors[k]}`, `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`); });
    for (const n of graph.nodes) { const e = all.find((x) => x.id === n.id); if (e?.image) void assetUrl(e.image).then((u) => u && load(`p:${e.image}`, u)); }
    const image = new Map(all.map((e) => [e.id, e.image]));

    paint.current = () => {
      const { w, h } = size.current, d = devicePixelRatio || 1, { x, y, k } = view.current, active = hover.current ?? null;
      c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h); c.setTransform(d * k, 0, 0, d * k, d * x, d * y);
      const lit = (id: Id) => !active || id === active || near.get(active)?.has(id);
      for (const e of graph.edges) { const a = at.get(e.a), b = at.get(e.b); if (!a || !b) continue; const on = active && (e.a === active || e.b === active); c.globalAlpha = active ? (on ? 0.95 : 0.1) : 0.42; c.strokeStyle = e.rel === 'verfeindet' ? colors.faction : line; c.lineWidth = (on ? 2.4 : 1.3) / Math.max(0.6, Math.min(1, k)); c.setLineDash(e.rel === 'erwähnt' ? [5, 5] : []); c.beginPath(); const mx = (a.x + b.x) / 2 + (b.y - a.y) * 0.07, my = (a.y + b.y) / 2 - (b.x - a.x) * 0.07; c.moveTo(a.x, a.y); c.quadraticCurveTo(mx, my, b.x, b.y); c.stroke();
        if (on || (focus && k > 0.75 && (e.a === focus || e.b === focus))) { c.globalAlpha = 1; c.font = `600 13px 'Alegreya Sans', sans-serif`; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = bg; c.setLineDash([]); c.strokeText(e.rel, mx, my + 4); c.fillStyle = quiet; c.fillText(e.rel, mx, my + 4); } }
      c.setLineDash([]);
      for (const n of graph.nodes) {
        const r = nodeRadius(n), color = colors[n.kind], pic = pictures.current.get(`p:${image.get(n.id)}`), icon = pictures.current.get(`i:${n.kind}:${color}`);
        c.globalAlpha = lit(n.id) ? 1 : 0.22; c.beginPath(); c.arc(n.x, n.y, r, 0, 7); c.fillStyle = bg; if (n.id === focus) { c.shadowColor = colors.quest; c.shadowBlur = 26; } c.fill(); c.shadowBlur = 0;
        if (pic?.complete && pic.naturalWidth) { c.save(); c.clip(); const s = (r * 2) / Math.min(pic.naturalWidth, pic.naturalHeight); c.drawImage(pic, n.x - (pic.naturalWidth * s) / 2, n.y - (pic.naturalHeight * s) / 2, pic.naturalWidth * s, pic.naturalHeight * s); c.restore(); }
        else if (icon?.complete && icon.naturalWidth) c.drawImage(icon, n.x - r * 0.66, n.y - r * 0.66, r * 1.32, r * 1.32);
        c.beginPath(); c.arc(n.x, n.y, r, 0, 7); c.strokeStyle = n.id === focus ? colors.quest : color; c.lineWidth = n.id === focus || n.id === active ? 3.4 : 2; c.stroke();
        if (k * r > 11 || lit(n.id) && active || n.id === focus) { const f = Math.max(12.5, Math.min(17, 11 + n.deg * 0.7)) / Math.max(0.72, Math.min(1.25, k)); c.font = `600 ${f}px 'Alegreya Sans', sans-serif`; c.textAlign = 'center'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = bg; const t = n.name.length > 26 ? `${n.name.slice(0, 25)}…` : n.name; c.strokeText(t, n.x, n.y + r + f); c.fillStyle = text; c.fillText(t, n.x, n.y + r + f); }
      }
      c.globalAlpha = 1;
    };
    const run = () => { raf.current = 0; if (heat.current > 0.02) { step(graph, heat.current); heat.current *= 0.965; } paint.current(); if (heat.current > 0.02) raf.current = requestAnimationFrame(run); };
    const wake = (h = 0) => { heat.current = Math.max(heat.current, h); if (!raf.current) raf.current = requestAnimationFrame(run); };
    fit.current = () => { const b = bounds(graph.nodes, 46), { w } = size.current, top = w < 700 ? 150 : 56, h = Math.max(120, size.current.h - top), k = Math.max(0.12, Math.min(1.5, w / b.w, h / b.h)); view.current = { k, x: w / 2 - (b.x + b.w / 2) * k, y: top + h / 2 - (b.y + b.h / 2) * k }; wake(); };
    const measure = () => { const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1; size.current = { w: r.width, h: r.height }; cv.width = r.width * d; cv.height = r.height * d; };
    const ro = new ResizeObserver(() => { measure(); fit.current(); }); ro.observe(cv); measure(); fit.current();

    const world = (px: number, py: number) => { const r = cv.getBoundingClientRect(), v = view.current; return { x: (px - r.left - v.x) / v.k, y: (py - r.top - v.y) / v.k }; };
    const pickAt = (px: number, py: number): GNode | undefined => { const p = world(px, py), slack = 6 / view.current.k; for (let i = graph.nodes.length - 1; i >= 0; i--) { const n = graph.nodes[i]; if (Math.hypot(n.x - p.x, n.y - p.y) <= nodeRadius(n) + slack) return n; } };
    const zoom = (px: number, py: number, f: number) => { const r = cv.getBoundingClientRect(), v = view.current, k = Math.max(0.12, Math.min(3.5, v.k * f)), x = px - r.left, y = py - r.top; view.current = { k, x: x - ((x - v.x) / v.k) * k, y: y - ((y - v.y) / v.k) * k }; wake(); };
    const fingers = new Map<number, { x: number; y: number }>(); let node: GNode | undefined, moved = 0;
    const down = (e: PointerEvent) => { cv.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; node = fingers.size === 1 ? pickAt(e.clientX, e.clientY) : undefined; if (node) node.held = true; };
    const move = (e: PointerEvent) => {
      const old = fingers.get(e.pointerId);
      if (!old) { const n = pickAt(e.clientX, e.clientY)?.id ?? null; if (n !== hover.current) { hover.current = n; cv.style.cursor = n ? 'pointer' : 'grab'; wake(); } return; }
      const dx = e.clientX - old.x, dy = e.clientY - old.y; moved += Math.abs(dx) + Math.abs(dy);
      if (fingers.size === 2) { const [a, b] = [...fingers.values()], before = Math.hypot(a.x - b.x, a.y - b.y); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); const [p, q] = [...fingers.values()]; zoom((p.x + q.x) / 2, (p.y + q.y) / 2, Math.hypot(p.x - q.x, p.y - q.y) / (before || 1)); return; }
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (node) { node.x += dx / view.current.k; node.y += dy / view.current.k; if (moved > 5) wake(0.35); } else { view.current.x += dx; view.current.y += dy; wake(); }
    };
    const up = (e: PointerEvent) => { fingers.delete(e.pointerId); if (node) { node.held = false; if (moved < 6 && e.type === 'pointerup') peekEntity(node.id); node = undefined; } for (const n of graph.nodes) known.current.set(n.id, { x: n.x, y: n.y }); };
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoom(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0014)); };
    const leave = () => { hover.current = null; wake(); };
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', leave); cv.addEventListener('wheel', wheel, { passive: false });
    for (const n of graph.nodes) known.current.set(n.id, { x: n.x, y: n.y });
    return () => { ro.disconnect(); cancelAnimationFrame(raf.current); raf.current = 0; cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up); cv.removeEventListener('pointerleave', leave); cv.removeEventListener('wheel', wheel); };
  }, [graph, all.length]);

  const zoomBy = (f: number) => { const { w, h } = size.current, v = view.current, k = Math.max(0.12, Math.min(3.5, v.k * f)); view.current = { k, x: w / 2 - ((w / 2 - v.x) / v.k) * k, y: h / 2 - ((h / 2 - v.y) / v.k) * k }; paint.current(); };
  const setFocus = (id: Id | null) => { location.hash = id ? viewHref('netz', { fokus: id }) : viewHref('netz'); };
  if (all.filter((e) => GRAPH_KINDS.includes(e.kind)).length < 2) return <EmptyState icon={Web} title="Noch keine Fäden" action={<LinkButton variant="haupt" href={viewHref('orte')}>Orte anlegen</LinkButton>}>Sobald es zwei Einträge gibt, zeigt das Netz, wer mit wem und was mit wo zusammenhängt. Verbindungen entstehen durch Orte, Beziehungen und [[Namen]] in Texten.</EmptyState>;
  const mine = focus ? full.edges.filter((e) => e.a === focus || e.b === focus) : [];
  return <section className="welt-netz"><canvas ref={canvas} role="img" aria-label={`Beziehungsnetz mit ${graph.nodes.length} Einträgen und ${graph.edges.length} Verbindungen`} />
    <div ref={icons} hidden>{GRAPH_KINDS.map((k) => { const I = kindInfo(k).icon; return <span key={k} data-k={k}><I /></span>; })}</div>
    <div className="welt-netz-kopf"><div className="welt-netz-suche"><EntityPicker kind={GRAPH_KINDS} value={focus ?? null} allowCreate={false} placeholder="Eintrag in die Mitte holen" onChange={setFocus} /></div>
      {chosen && <Segmented label="Tiefe" value={depth} onChange={setDepth} options={[{ value: '1', label: '1 Schritt' }, { value: '2', label: '2' }, { value: '3', label: '3' }]} />}
      <div className="welt-legende" role="group" aria-label="Anzeigen">{kinds.map((k) => { const I = kindInfo(k).icon; return <button type="button" key={k} aria-pressed={!off.includes(k)} style={{ '--m': `var(${VAR[k]})` } as any} onClick={() => setOff(off.includes(k) ? off.filter((x) => x !== k) : [...off, k])}><I aria-hidden />{kindInfo(k).many}</button>; })}</div></div>
    <div className="welt-netz-zoom"><IconButton icon={ZoomIn} label="Näher heran" onClick={() => zoomBy(1.35)} /><IconButton icon={ZoomOut} label="Weiter weg" onClick={() => zoomBy(1 / 1.35)} /><IconButton icon={Fit} label="Alles zeigen" onClick={() => fit.current()} /></div>
    {chosen && <aside className="welt-netz-seite"><h3>{chosen.name}</h3>{mine.map((e) => <div key={e.a + e.b}><EntityChip id={e.a === focus ? e.b : e.a} /> <span className="leise">{e.rel}</span></div>)}{!mine.length && <p className="leise">Noch keine Verbindung. Setze im Artikel einen Ort, eine Beziehung oder einen [[Namen]].</p>}</aside>}
  </section>;
}
