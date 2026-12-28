import { lazy } from 'react';
import type { ModuleManifest } from '@/core/registry';
import Raven from '~icons/game-icons/raven';

export default {
  id: 'gedaechtnis', area: 'zentrale', order: 25, title: 'Gedächtnis', tagline: 'Offene Fäden, Widersprüche, Fragen', icon: Raven, phase: 12, status: 'bereit',
  view: () => import('./View'),
  widgets: [{ id: 'gedaechtnis', title: 'Gedächtnis', icon: Raven, w: 4, h: 4, component: lazy(() => import('./Widget')) }],
  commands: [
    { id: 'gedaechtnis.fragen', label: 'Das Gedächtnis fragen', hint: 'Wer war der Wirt?', icon: Raven, run: () => { location.hash = '#/m/gedaechtnis?frage='; } },
    { id: 'gedaechtnis.faeden', label: 'Offene Fäden zeigen', hint: 'Was noch lose ist', icon: Raven, run: () => { location.hash = '#/m/gedaechtnis?art=faden'; } },
  ],
} satisfies ModuleManifest;
