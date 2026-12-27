import { lazy } from 'react';
import type { ModuleManifest } from '@/core/registry';
import Icon from '~icons/game-icons/compass';

export default {
  id: 'reisen', area: 'welt', order: 60, title: 'Reisen', tagline: 'Routen, Wachen, Vorräte', icon: Icon, phase: 11, status: 'bereit',
  view: () => import('./View'),
  kinds: ['journey'], counts: ['journey'],
  widgets: [{ id: 'reise', title: 'Unterwegs', icon: Icon, w: 4, h: 3, component: lazy(() => import('./Widget')) }],
  create: [{ kind: 'journey', label: 'Reise' }],
} satisfies ModuleManifest;
