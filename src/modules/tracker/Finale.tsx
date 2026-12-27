import { useEffect, useState } from 'react';
import { db } from '@/core/db';
import { getSetting } from '@/core/db';
import { useBus } from '@/core/hooks';
import { peekEntity, toast } from '@/core/store';
import { sound } from '@/core/sound';
import type { Entity } from '@/core/types';
import { Ritualuhr } from './Uhr';

/** Mounted for the whole app: thresholds as a message, a full tracker as a short scene over everything. Never blocks a click. */
export default function Finale() {
  const [now, setNow] = useState<{ t: Entity<'tracker'>; text: string } | null>(null);
  useBus('tracker.reached', (p) => { void (async () => {
    const t = (await db.entities.get(p.trackerId)) as Entity<'tracker'> | undefined;
    if (!t) return;
    if (p.at >= t.data.max && (await getSetting('tracker:finale', true))) { sound.sfx('glocke'); setNow({ t, text: p.text }); }
    else toast(p.text.startsWith(t.name) ? p.text : `${t.name}: ${p.text}`, { tone: 'warnung', action: { label: 'Ansehen', run: () => peekEntity(t.id) } });
  })(); });
  useEffect(() => { if (!now) return; const x = setTimeout(() => setNow(null), 5200); return () => clearTimeout(x); }, [now]);
  if (!now) return null;
  return <div className="tr-finale" role="alert" key={now.t.id + now.t.updatedAt}><Ritualuhr data={{ ...now.t.data, value: now.t.data.max }} size={300} name={now.t.name} /><h2>{now.t.name}</h2><p>{now.text.replace(`${now.t.name}: `, '')}</p></div>;
}
