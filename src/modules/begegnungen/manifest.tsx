import { lazy } from 'react';
import type { ModuleManifest } from '@/core/registry';
import Icon from '~icons/game-icons/battle-gear';

export default {
  id: 'begegnungen', area: 'planen', order: 30, title: 'Begegnungen', tagline: 'Gegner wählen, Schwierigkeit prüfen', icon: Icon, phase: 5, status: 'bereit',
  view: () => import('./View'),
  kinds: ['encounter'], counts: ['encounter'],
  create: [{ kind: 'encounter', label: 'Begegnung' }],
  widgets: [{ id: 'begegnungen', title: 'Begegnungen', icon: Icon, w: 4, h: 3, component: lazy(() => import('./Widget')) }],
} satisfies ModuleManifest;
