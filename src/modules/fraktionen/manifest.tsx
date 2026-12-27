import { lazy } from 'react';
import type { ModuleManifest } from '@/core/registry';
import Banner from '~icons/game-icons/vertical-banner';

export default {
  id: 'fraktionen', area: 'welt', order: 30, title: 'Fraktionen', tagline: 'Einfluss, Ruf und Feindschaften', icon: Banner, phase: 2, status: 'bereit',
  kinds: ['faction'], counts: ['faction'], view: () => import('./View'),
  widgets: [{ id: 'ruf', title: 'Ruf bei den Fraktionen', icon: Banner, w: 4, h: 3, component: lazy(() => import('./Widget')) }],
  create: [{ kind: 'faction', label: 'Fraktion' }],
} satisfies ModuleManifest;
