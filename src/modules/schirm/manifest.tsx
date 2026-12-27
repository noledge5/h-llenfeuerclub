import { lazy } from 'react';
import type { ModuleManifest } from '@/core/registry';
import Schirm from '~icons/game-icons/tabletop-players';
import Regeln from '~icons/game-icons/rule-book';
import Dice from '~icons/game-icons/perspective-dice-six-faces-random';
import Note from '~icons/game-icons/papers';
import Secret from '~icons/game-icons/secret-book';
import Watch from '~icons/game-icons/stopwatch';
import Stage from '~icons/game-icons/theater-curtains';
import { startScreenListener } from './service';

export default {
  id: 'schirm', area: 'spielen', order: 30, title: 'Spielleiterschirm', tagline: 'Alles im Blick, frei sortiert', icon: Schirm, phase: 5, status: 'bereit',
  fullscreen: true,
  view: () => import('./SchirmView'),
  kinds: ['layout'],
  boot: startScreenListener,
  widgets: [
    { id: 'regel-spickzettel', title: 'Spickzettel', icon: Regeln, w: 4, h: 6, component: lazy(() => import('./widgets/Spickzettel')) },
    { id: 'zufall', title: 'Schneller Zufall', icon: Dice, w: 4, h: 3, component: lazy(() => import('./widgets/Zufall')) },
    { id: 'notizzettel', title: 'Notizzettel', icon: Note, w: 3, h: 3, component: lazy(() => import('./widgets/Notizzettel')) },
    { id: 'geheimnisse', title: 'Geheimnisse hier', icon: Secret, w: 4, h: 3, component: lazy(() => import('./widgets/Geheimnisse')) },
    { id: 'stoppuhr', title: 'Stoppuhr', icon: Watch, w: 3, h: 2, component: lazy(() => import('./widgets/Stoppuhr')) },
    { id: 'spielerbildschirm', title: 'Das sehen alle', icon: Stage, w: 4, h: 3, component: lazy(() => import('./widgets/Spielerbildschirm')) },
  ],
} satisfies ModuleManifest;
