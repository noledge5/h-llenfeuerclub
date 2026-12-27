import { lazy } from 'react';
import Abacus from '~icons/game-icons/abacus';
import type { ModuleManifest } from '@/core/registry';

export default {
  id: 'statistik', area: 'zentrale', order: 40, phase: 5, status: 'bereit',
  title: 'Statistik', tagline: 'Würfe, Kämpfe, Spielzeit', icon: Abacus,
  view: () => import('./StatistikView'),
  commands: [{ id: 'statistik.titel', label: 'Titel des Abends vergeben', hint: 'Rekorde für den Spielerbildschirm', icon: Abacus, run: () => { location.hash = '#/m/statistik?ansicht=titel'; } }],
  widgets: [{ id: 'chronik-zahlen', title: 'Chronik in Zahlen', icon: Abacus, w: 4, h: 3, where: ['zentrale'], component: lazy(() => import('./ChronikWidget')) }],
} satisfies ModuleManifest;
