import { useSyncExternalStore } from 'react';
import { db } from './db';
import { moduleForKind } from './registry';
import type { Entity, Id } from './types';

/** Hash routes, so the app also runs from a file: #/m/<module>/<entity>/<sub>?key=value */
export interface Route { path: string[]; query: URLSearchParams; raw: string }
const parse = (raw: string): Route => {
  const [p, q] = raw.replace(/^#\/?/, '').split('?');
  return { path: p.split('/').filter(Boolean).map(decodeURIComponent), query: new URLSearchParams(q ?? ''), raw };
};
let cache = parse(typeof location === 'undefined' ? '' : location.hash);
const subscribe = (cb: () => void) => { addEventListener('hashchange', cb); return () => removeEventListener('hashchange', cb); };
const snapshot = () => (cache.raw === location.hash ? cache : (cache = parse(location.hash)));
export const useRoute = () => useSyncExternalStore(subscribe, snapshot, snapshot);

export function navigate(to: string, replace = false) {
  const hash = `#/${to.replace(/^#?\/?/, '')}`;
  if (replace) { history.replaceState(null, '', hash); dispatchEvent(new HashChangeEvent('hashchange')); } else location.hash = hash;
}
export const moduleHref = (moduleId: string, id?: Id, query?: Record<string, string>) =>
  `#/m/${moduleId}${id ? `/${encodeURIComponent(id)}` : ''}${query ? `?${new URLSearchParams(query)}` : ''}`;
export const entityHref = (e: Pick<Entity, 'id' | 'kind'>) => { const m = moduleForKind(e.kind); return m ? moduleHref(m.id, e.id) : '#/'; };
/** Opens an entity in the module that owns its kind. */
export async function openEntity(id: Id) {
  const e = await db.entities.get(id);
  if (e) location.hash = entityHref(e);
}
