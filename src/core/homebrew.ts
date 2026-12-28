import { liveQuery } from 'dexie';
import { useSyncExternalStore } from 'react';
import { emit } from './bus';
import { db } from './db';
import { DAMAGE_TYPES } from './rules';
import { useApp } from './store';
import type { CharacterData, DamageType, Entity, Id } from './types';

/**
 * Damage types and powers a campaign has invented for itself. They live in `campaign.data.homebrew`. The damage types join
 * `DAMAGE_TYPES`, so every list and every name knows them. The id of an own damage type is its first name: a device that has
 * never heard of it still shows a readable word.
 */
export interface OwnDamage { id: string; name: string; color: string }
export interface OwnPower { id: Id; name: string; max: number; per: 'kurz' | 'lang' }
export interface Homebrew { damage?: OwnDamage[]; powers?: OwnPower[] }
const STANDARD = DAMAGE_TYPES.length;
/** Powers somebody in this campaign has: own ones and those of the classes. For the lists of the automation. */
export const POWERS: { id: Id; name: string }[] = [];
let version = 0;
const listeners = new Set<() => void>();
const tell = () => { version++; listeners.forEach((l) => l()); };

export function setOwnDamage(list: OwnDamage[] = []) {
  DAMAGE_TYPES.splice(STANDARD, DAMAGE_TYPES.length, ...list.map((d) => ({ ...d, id: d.id as DamageType })));
  tell();
}
export function setPowers(own: OwnPower[] = [], heroes: Pick<CharacterData, 'resources'>[] = []) {
  const all = new Map(own.map((p) => [p.id, p.name]));
  for (const h of heroes) for (const r of h.resources ?? []) if (!all.has(r.id)) all.set(r.id, r.name);
  POWERS.splice(0, POWERS.length, ...[...all].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'de')));
  tell();
}
/** Re-renders when the campaign gets a new damage type or power. */
export const useHomebrew = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => version);
export const isOwnDamage = (id: string) => DAMAGE_TYPES.findIndex((d) => d.id === id) >= STANDARD;

/** Tells everybody which powers a change of the sheet has used up or refilled. */
export function emitPowers(e: Pick<Entity, 'id' | 'name' | 'campaignId'>, before: CharacterData, after: CharacterData) {
  for (const r of after.resources ?? []) {
    const old = before.resources?.find((x) => x.id === r.id), left = Math.max(0, r.max - r.used), was = old ? Math.max(0, old.max - old.used) : left;
    if (left !== was) emit('power.changed', { characterId: e.id, name: e.name, powerId: r.id, power: r.name, left, max: r.max, delta: left - was }, e.campaignId);
  }
}

/** Follows the active campaign. */
export function startHomebrew() {
  let subs: { unsubscribe: () => void }[] = [];
  const follow = (campaign: Id | null) => {
    subs.forEach((s) => s.unsubscribe());
    if (!campaign) { subs = []; setOwnDamage(); setPowers(); return; }
    let last = '', own: OwnPower[] = [], heroes: CharacterData[] = [];
    subs = [
      liveQuery(() => db.entities.get(campaign)).subscribe((c) => { const h = (c?.data.homebrew ?? {}) as Homebrew, key = JSON.stringify(h); if (key === last) return; last = key; own = h.powers ?? []; setOwnDamage(h.damage); setPowers(own, heroes); }),
      liveQuery(() => db.entities.where('[campaignId+kind]').equals([campaign, 'character']).filter((e) => !e.deletedAt).toArray()).subscribe((l) => { heroes = l.map((e) => e.data); setPowers(own, heroes); }),
    ];
  };
  let now = useApp.getState().campaignId;
  follow(now);
  useApp.subscribe((s) => { if (s.campaignId !== now) follow((now = s.campaignId)); });
}
