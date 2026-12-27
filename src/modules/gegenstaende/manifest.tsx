import { lazy } from 'react';
import Purse from '~icons/game-icons/two-coins';
import Chest from '~icons/game-icons/open-treasure-chest';
import type { ModuleManifest } from '@/core/registry';
import { navigate } from '@/core/router';

export default {
  id: 'gegenstaende', area: 'erstellen', order: 50, phase: 7, status: 'bereit',
  title: 'Gegenstände', tagline: 'Waffen, Tränke, Artefakte', icon: Chest,
  view: () => import('./View'),
  kinds: ['item'], counts: ['item'],
  create: [{ kind: 'item', label: 'Gegenstand', init: { source: 'eigen' } }],
  commands: [
    { id: 'ruestkammer', label: 'Rüstkammer öffnen', icon: Chest, run: () => navigate('m/gegenstaende') },
    { id: 'gruppeninventar', label: 'Inventar der Gruppe', icon: Purse, run: () => navigate('m/gegenstaende?ansicht=gruppe') },
  ],
  widgets: [{ id: 'gruppenkasse', title: 'Gruppenkasse', icon: Purse, w: 3, h: 3, component: lazy(() => import('./Widget')) }],
  seeds: [{ id: 'gegenstaende-srd', version: 2, load: () => import('./seed').then((m) => m.srdItems()) }],
  fullscreen: true,
} satisfies ModuleManifest;
