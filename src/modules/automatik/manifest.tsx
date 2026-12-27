import { lazy } from 'react';
import type { ModuleManifest } from '@/core/registry';
import Icon from '~icons/game-icons/domino-tiles';
import Letter from '~icons/game-icons/wax-seal';

export default {
  id: 'automatik', area: 'erstellen', order: 80, title: 'Automatik', tagline: 'Wenn dies geschieht, dann das', icon: Icon, phase: 10, status: 'bereit',
  view: () => import('./AutomatikView'),
  kinds: ['automation', 'proposal'], counts: ['automation'],
  boot: () => { void import('./engine').then((m) => m.startEngine()); },
  global: lazy(() => import('./Siegel')),
  seeds: [{ id: 'automatik', version: 1, load: async () => (await import('./vorlagen')).fertigeRegeln() }],
  commands: [{ id: 'automatik-post', label: 'Offene Vorschläge ansehen', hint: 'Folgen bestätigen oder verwerfen', icon: Letter, run: () => { location.hash = '#/m/automatik?ansicht=post'; } }],
  widgets: [{ id: 'vorschlaege', title: 'Vorschläge', icon: Letter, w: 4, h: 3, component: lazy(() => import('./Widget')) }],
} satisfies ModuleManifest;
