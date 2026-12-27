import { lazy } from 'react';
import type { ModuleManifest } from '@/core/registry';
import { navigate } from '@/core/router';
import { toast, useApp } from '@/core/store';
import Castle from '~icons/game-icons/castle';
import Rewind from '~icons/game-icons/backward-time';
import { takeSnapshot, watchSnapshots } from './zeitpunkte';

export default {
  id: 'kampagnen', area: 'zentrale', order: 10, phase: 1, status: 'bereit',
  title: 'Kampagnen', tagline: 'Anlegen, wechseln, kopieren, archivieren', icon: Castle,
  view: () => import('./View'),
  kinds: ['campaign'], counts: ['campaign'],
  commands: [
    { id: 'kampagne-neu', label: 'Neue Kampagne', hint: 'Name, Landschaft, Regeln', icon: Castle, run: () => navigate('m/kampagnen/neu') },
    { id: 'zeitpunkt', label: 'Zeitpunkt festhalten', hint: 'Stand der ganzen Kampagne sichern', icon: Rewind, run: () => { const c = useApp.getState().campaignId; if (c) void takeSnapshot(c, 'hand', 'Von Hand').then((s) => s && toast('Zeitpunkt festgehalten', { tone: 'gut' })); } },
  ],
  widgets: [{ id: 'kampagne', title: 'Kampagne', icon: Castle, w: 5, h: 3, component: lazy(() => import('./Widget')) }],
  boot: watchSnapshots,
} satisfies ModuleManifest;
