import { lazy, Suspense, useEffect } from 'react';
import { useSetting } from '@/core/hooks';
import { RUNDE } from './boot';
import { starteLeitung } from './verwaltung';
import type { Runde } from './typen';

const Antraege = lazy(() => import('./Antraege'));
/** Keeps the round alive on every screen of the app, not only while its page is open. */
export default function Leitung() {
  const [r] = useSetting<Runde | null>(RUNDE, null);
  useEffect(() => (r?.aktiv ? starteLeitung(r) : undefined), [r?.aktiv, r?.start]);
  return r?.aktiv ? <Suspense fallback={null}><Antraege /></Suspense> : null;
}
