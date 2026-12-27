import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/core/db';
import type { WidgetProps } from '@/core/registry';
import { entityHref } from '@/core/router';
import type { Entity } from '@/core/types';
import { EntityImage, kindInfo } from '@/ui';
import { iconOf } from './icons';
import './welt.css';

const HIDE = new Set(['campaign', 'session', 'layout', 'proposal', 'combat', 'todo', 'tracker', 'dicepreset']);
const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'gerade eben' : m < 60 ? `vor ${m} Min.` : m < 1440 ? `vor ${Math.round(m / 60)} Std.` : m < 2880 ? 'gestern' : `vor ${Math.round(m / 1440)} Tagen`; };
/** The last things you touched, to go on where you stopped. */
export default function WidgetZuletzt({ campaignId }: WidgetProps) {
  const rows = useLiveQuery(async () => (await db.entities.where('campaignId').equals(campaignId).filter((e) => !e.deletedAt && !HIDE.has(e.kind)).reverse().sortBy('updatedAt')).slice(0, 8) as Entity<any>[], [campaignId]);
  if (!rows) return null;
  if (!rows.length) return <p className="leise" style={{ padding: 14 }}>Noch nichts geschrieben. Dein letzter Eintrag erscheint hier. <a href="#/m/welt">Weltenbuch aufschlagen</a></p>;
  return <div className="welt-w-liste">{rows.map((e) => { const I = iconOf(e); return <a key={e.id} className="welt-zeile" href={entityHref(e)}>{e.image ? <EntityImage entity={e} size={36} /> : <span className="welt-siegel klein"><I aria-hidden /></span>}<span><b>{e.name}</b><small>{kindInfo(e.kind).one}, {ago(e.updatedAt)}</small></span></a>; })}</div>;
}
