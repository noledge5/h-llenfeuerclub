import { lazy } from 'react';
import Scroll from '~icons/game-icons/tied-scroll';
import Letter from '~icons/game-icons/envelope';
import type { ModuleManifest } from '@/core/registry';
import './types';

export default {
  id: 'handouts', area: 'planen', order: 40, title: 'Handouts & Dialoge', tagline: 'Briefe, Steckbriefe, Gespräche', icon: Scroll, phase: 2, status: 'bereit',
  view: () => import('./HandoutsView'),
  kinds: ['handout', 'dialogue'], counts: ['handout', 'dialogue'],
  widgets: [{ id: 'handouts', title: 'Handouts', icon: Letter, w: 4, h: 3, component: lazy(() => import('./HandoutsWidget')) }],
  create: [
    { kind: 'handout', label: 'Handout', init: { data: { style: 'brief', text: '', form: 'blatt', font: 'hand', age: 35, damage: 20 } } },
    { kind: 'dialogue', label: 'Dialog' },
  ],
} satisfies ModuleManifest;
