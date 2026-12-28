import { lazy } from 'react';
import type { ModuleManifest } from '@/core/registry';
import Icon from '~icons/game-icons/crossed-swords';

export default {
  id: 'kampf', area: 'spielen', order: 20, title: 'Kampf', tagline: 'Initiative, Runden, Zustände', icon: Icon, phase: 5, status: 'bereit', fullscreen: true,
  view: () => import('./View'),
  boot: () => { void import('./filmTaten').then((m) => m.bootFilm()); },
  kinds: ['combat'],
  widgets: [{ id: 'initiative', title: 'Initiative', icon: Icon, w: 4, h: 5, component: lazy(() => import('./Widget')) }],
  commands: [{ id: 'kampf-oeffnen', label: 'Kampf öffnen', hint: 'Laufender Kampf oder schneller Kampf', icon: Icon, run: () => { location.hash = '#/m/kampf'; } }],
} satisfies ModuleManifest;
