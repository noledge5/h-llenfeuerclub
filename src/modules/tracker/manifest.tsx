import { lazy } from 'react';
import type { ModuleManifest } from '@/core/registry';
import Icon from '~icons/game-icons/sands-of-time';
import { startTracker } from './service';

export default {
  id: 'tracker', area: 'zentrale', order: 30, title: 'Tracker', tagline: 'Rituale, Fristen, Verdacht, Vorräte', icon: Icon, phase: 5, status: 'bereit',
  view: () => import('./TrackerView'),
  kinds: ['tracker'], counts: ['tracker'],
  boot: startTracker,
  global: lazy(() => import('./Finale')),
  create: [{ kind: 'tracker', label: 'Tracker' }],
  commands: [{ id: 'tracker-werte', label: 'Alle Werte auf einen Blick', hint: 'Trefferpunkte, Vorräte, Ruf, Fristen', icon: Icon, run: () => { location.hash = '#/m/tracker?ansicht=werte'; } }],
  widgets: [{ id: 'tracker', title: 'Tracker', icon: Icon, w: 4, h: 4, component: lazy(() => import('./Widget')) }],
} satisfies ModuleManifest;
