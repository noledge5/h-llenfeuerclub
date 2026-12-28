import { liveQuery } from 'dexie';
import { useSyncExternalStore } from 'react';
import { db, updateEntity } from '@/core/db';
import type { CharacterData, Entity } from '@/core/types';
import { summaryOf } from './bauen';
import { OWN, ownVersion, registerOwn, watchOwn } from './daten/eigene';
import { applyRules, backgroundOf, speciesOf, subclassOf, edition } from './regeln';
import { classRule } from './daten/klassen';

/** Re-renders when own classes, species, backgrounds or feats change. */
export const useOwnRules = () => useSyncExternalStore(watchOwn, ownVersion);
let ready = () => {}; export const ownReady = new Promise<void>((ok) => { ready = ok; });

const mine = (id?: string | null) => !!id && [OWN.classes, OWN.species, OWN.backgrounds, OWN.feats, OWN.subs].some((l) => l.some((x) => x.id === id));
export const usesOwn = (d: CharacterData) => mine(d.speciesId) || mine(d.backgroundId) || (d.classes ?? []).some((c) => mine(c.id) || mine(c.subclassId)) || (d.feats ?? []).some((f) => mine(f.id));
/** The sheet after a change of its rules: names, features, resources and feats follow, everything played stays. Pure. */
export function withOwnRules(d: CharacterData): CharacterData {
  const next: CharacterData = { ...d,
    species: d.speciesId ? speciesOf(d)?.name ?? d.species : d.species, background: d.backgroundId ? backgroundOf(d)?.name ?? d.background : d.background,
    classes: d.classes.map((c) => { const r = classRule(c.id), s = r && c.subclassId ? subclassOf(r, edition(d), c) : undefined; return r?.own || s ? { ...c, name: r!.name, hitDie: r!.hitDie, ...(s ? { subclass: s.name } : {}) } : c; }),
    feats: (d.feats ?? []).map((f) => { const o = f.id ? OWN.feats.find((x) => x.id === f.id) : undefined; return o ? { ...f, name: o.name, text: o.text, bonus: o.bonus } : f; }) };
  // a class that is gone for good keeps what it gave
  return d.classes.every((c) => classRule(c.id)) ? applyRules(next) : next;
}
export async function refreshSheets() {
  const rows = (await db.entities.where('kind').equals('character').toArray()) as Entity<'character'>[];
  for (const e of rows) if (!e.deletedAt && e.data.classes && usesOwn(e.data)) {
    const data = withOwnRules(e.data);
    if (JSON.stringify(data) !== JSON.stringify(e.data)) await updateEntity<'character'>(e.id, (x) => { x.data = withOwnRules(x.data); x.summary = summaryOf(x.data); }, { version: false });
  }
}
/** Own rules count at once, on every sheet that uses them. */
export function followOwnRules() {
  liveQuery(() => db.entities.where('kind').anyOf(['class', 'species', 'background', 'feat']).filter((e) => !!(e.data as any)?.own).toArray()).subscribe({
    next: (rows) => { registerOwn(rows); ready(); void refreshSheets().catch((e) => console.error('charaktere', e)); }, error: (e) => { ready(); console.error('charaktere', e); },
  });
}
