import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { campaignCalendar } from '@/core/clock';
import { db, getSetting, restoreEntity, setSetting, updateEntity } from '@/core/db';
import { useCampaignId, useSetting } from '@/core/hooks';
import { toast } from '@/core/store';
import type { Entity, Id } from '@/core/types';
import { openFile } from './akte';
import { check, type Finding, type Remedy } from './pruefen';

export interface Prefs { off: string[]; patience: number | null }
type Away = Record<string, number>;
const NONE: Prefs = { off: [], patience: null }, EMPTY: Away = {};
export const prefsKey = (c: Id) => `gedaechtnis:regeln:${c}`;
export const awayKey = (c: Id) => `gedaechtnis:weg:${c}`;
const MARKS = ['scene.started', 'scene.completed', 'note.logged', 'npc.status', 'party.moved', 'quest.completed', 'faction.reputation'];

/** Everything the memory knows about the active campaign. undefined while loading, null without a campaign. */
export function useMemory() {
  const id = useCampaignId();
  const raw = useLiveQuery(async () => {
    if (!id) return null; const campaign = (await db.entities.get(id)) as Entity<'campaign'> | undefined; if (!campaign || campaign.deletedAt) return null;
    const [cal, rows, ...log] = await Promise.all([campaignCalendar(campaign), db.entities.where('campaignId').equals(id).toArray(), ...MARKS.map((t) => db.log.where('[campaignId+type]').equals([id, t]).toArray())]);
    return { campaign, cal, rows, log: log.flat() };
  }, [id]);
  const [prefs, setPrefs] = useSetting<Prefs>(prefsKey(id ?? '-'), NONE), [away] = useSetting<Away>(awayKey(id ?? '-'), EMPTY);
  const file = useMemo(() => raw && openFile(raw.campaign, raw.rows, raw.log, raw.cal), [raw]);
  const all = useMemo(() => (file ? check(file, prefs) : []), [file, prefs]);
  const open = useMemo(() => all.filter((x) => !away[x.id]), [all, away]), hidden = useMemo(() => all.filter((x) => away[x.id]), [all, away]);
  return { file, open, hidden, prefs, setPrefs, loading: raw === undefined };
}

export async function putAway(x: Finding, campaign: Id, back = false) {
  const now = { ...(await getSetting<Away>(awayKey(campaign), EMPTY)) }; if (back) delete now[x.id]; else now[x.id] = Date.now(); await setSetting(awayKey(campaign), now);
  if (!back) toast('Weggelegt. Das Gedächtnis fragt danach nicht mehr.', { action: { label: 'Rückgängig', run: () => void putAway(x, campaign, true) } });
}

/** The one tap that puts a finding right. Always with a way back. */
export async function remedy(r: Remedy) {
  const old = await db.entities.get(r.id); if (!old) return; const undo = { label: 'Rückgängig', run: () => void updateEntity(r.id, (e: Entity<any>) => { Object.assign(e, structuredClone(r.do === 'bekannt' ? { visibility: old.visibility } : r.do === 'zurueckholen' ? { deletedAt: old.deletedAt } : { data: { ...e.data, ...(r.do === 'geschehen' ? { done: old.data.done } : { checklist: old.data.checklist }) } })); }) };
  if (r.do === 'zurueckholen') await restoreEntity(r.id);
  else await updateEntity(r.id, (e: Entity<any>) => { if (r.do === 'geschehen') e.data.done = true; else if (r.do === 'bekannt') e.visibility = 'players'; else if (r.do === 'abhaken') for (const c of e.data.checklist ?? []) if (c.id === r.item) c.done = true; });
  toast({ geschehen: `„${old.name}“ ist geschehen.`, bekannt: `Die Gruppe kennt jetzt „${old.name}“.`, abhaken: 'Abgehakt.', zurueckholen: `„${old.name}“ ist zurück.` }[r.do], { tone: 'gut', action: undo });
}
