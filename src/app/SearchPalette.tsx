import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { createEntity, db } from '@/core/db';
import { MODULES } from '@/core/registry';
import { entityHref, moduleHref } from '@/core/router';
import { useApp } from '@/core/store';
import { kindInfo, Modal } from '@/ui';
import Plus from '~icons/lucide/plus';

interface Hit { key: string; title: string; sub: string; icon: any; run: () => void; score: number }
/** Ctrl+K: every entity, module and command. */
export function SearchPalette() {
  const { searchOpen, setSearch, campaignId } = useApp();
  const [q, setQ] = useState(''), [at, setAt] = useState(0);
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setSearch(!useApp.getState().searchOpen); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [setSearch]);
  useEffect(() => { if (searchOpen) { setQ(''); setAt(0); } }, [searchOpen]);
  const s = q.trim().toLowerCase();
  const entities = useLiveQuery(async () => {
    if (!searchOpen) return [];
    if (!s) return (await db.entities.where('campaignId').equals(campaignId ?? '').reverse().sortBy('updatedAt')).filter((e) => !e.deletedAt).slice(0, 8);
    return db.entities.filter((e) => !e.deletedAt && (e.campaignId === campaignId || e.campaignId === null) && (`${e.name} ${e.summary ?? ''} ${e.tags.join(' ')} ${s.length > 2 ? `${e.body ?? ''} ${e.secret ?? ''}` : ''}`).toLowerCase().includes(s)).limit(200).toArray();
  }, [searchOpen, s, campaignId]);
  const hits = useMemo<Hit[]>(() => {
    const go = (href: string) => () => { location.hash = href; };
    const score = (t: string) => { const x = t.toLowerCase(); return !s ? 1 : x === s ? 100 : x.startsWith(s) ? 60 : x.includes(` ${s}`) ? 40 : x.includes(s) ? 25 : 5; };
    const list: Hit[] = [];
    for (const m of MODULES) {
      if (!s || `${m.title} ${m.tagline}`.toLowerCase().includes(s)) list.push({ key: `m${m.id}`, title: m.title, sub: m.tagline, icon: m.icon, run: go(moduleHref(m.id)), score: score(m.title) + 4 });
      for (const c of m.commands ?? []) if (s && c.label.toLowerCase().includes(s)) list.push({ key: `c${c.id}`, title: c.label, sub: c.hint ?? m.title, icon: c.icon ?? m.icon, run: c.run, score: score(c.label) + 3 });
      for (const c of m.create ?? []) if (s && `${c.label} neu anlegen`.toLowerCase().includes(s)) list.push({ key: `n${m.id}${c.label}`, title: c.label, sub: 'Neu anlegen', icon: Plus, run: async () => { const e = await createEntity(c.kind, { name: c.label, ...(c.init as any), campaignId }); location.hash = entityHref(e); }, score: score(c.label) + 2 });
    }
    for (const e of entities ?? []) list.push({ key: e.id, title: e.name, sub: `${kindInfo(e.kind).one}${e.summary ? `, ${e.summary}` : ''}`, icon: kindInfo(e.kind).icon, run: go(entityHref(e)), score: score(e.name) + (e.campaignId ? 6 : 0) + (e.favorite ? 4 : 0) });
    // a whole question goes to the memory, which understands more than parts of words
    const memory = MODULES.find((m) => m.id === 'gedaechtnis');
    if (memory && campaignId && s.length > 2) list.push({ key: 'frage', title: `Das Gedächtnis fragen: ${q.trim()}`, sub: 'Sucht in allen Einträgen, Berichten und Geheimnissen', icon: memory.icon, run: go(moduleHref('gedaechtnis', undefined, { frage: q.trim() })), score: s.includes(' ') ? 30 : 0 });
    return list.sort((a, b) => b.score - a.score).slice(0, 40);
  }, [entities, s, q, campaignId]);
  if (!searchOpen) return null;
  const take = (h?: Hit) => { if (h) { setSearch(false); h.run(); } };
  return <Modal title="Suchen und springen" onClose={() => setSearch(false)} width={680}>
    <input className="eingabe" autoFocus aria-label="Suchen" placeholder="Name, Ort, Regel, Modul …" value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setAt(Math.min(at + 1, hits.length - 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(0, at - 1)); } if (e.key === 'Enter') take(hits[at]); }} />
    <div style={{ marginTop: 10, height: 'min(56dvh, 460px)', overflow: 'auto' }}>{hits.map((h, i) => <button type="button" key={h.key} className="eintrag" aria-current={i === at} onClick={() => take(h)}><h.icon aria-hidden style={{ width: 24, height: 24, flex: 'none', color: 'var(--glut)' }} /><div><b>{h.title}</b><small>{h.sub}</small></div></button>)}{!hits.length && <p className="leise" style={{ padding: 14 }}>Nichts gefunden.</p>}</div>
  </Modal>;
}
