import { useState } from 'react';
import { AREAS, MODULES } from '@/core/registry';
import { Modal, SearchInput } from '@/ui';
import Check from '~icons/lucide/check';
import { widgetsFor } from './WidgetHost';

/** All widgets of all modules, grouped by area. Stays open so that several can be added in a row. */
export function WidgetPicker({ where, used, onPick, onClose }: { where: 'zentrale' | 'schirm'; used: string[]; onPick: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState('');
  const s = q.trim().toLowerCase();
  const list = widgetsFor(where).filter((w) => !s || `${w.title} ${MODULES.find((m) => m.id === w.moduleId)?.title}`.toLowerCase().includes(s));
  const area = (moduleId: string) => MODULES.find((m) => m.id === moduleId)?.area;
  return <Modal title="Fenster auswählen" onClose={onClose} width={820}>
    <div className="stapel" style={{ '--s': '16px' } as any}>
      <SearchInput value={q} onChange={setQ} placeholder="Fenster suchen" />
      {AREAS.map((a) => { const mine = list.filter((w) => area(w.moduleId) === a.id); return mine.length > 0 && <section key={a.id} data-bereich={a.id} className="auswahl-gruppe"><h3>{a.title}</h3><div className="auswahl-gitter">{mine.map((w) => { const there = used.includes(w.id); return <button key={w.id} type="button" className="auswahl-karte" disabled={there} onClick={() => onPick(w.id)}><w.icon aria-hidden /><b>{w.title}</b><small>{there ? 'liegt schon da' : MODULES.find((m) => m.id === w.moduleId)?.title}</small>{there && <Check aria-hidden className="auswahl-haken" />}</button>; })}</div></section>; })}
      {!list.length && <p className="leise">Kein Fenster passt zu „{q}“.</p>}
    </div>
  </Modal>;
}
