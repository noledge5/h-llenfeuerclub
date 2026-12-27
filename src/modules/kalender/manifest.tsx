import { lazy } from 'react';
import type { ModuleManifest } from '@/core/registry';
import Icon from '~icons/game-icons/aztec-calendar-sun';
import Dial from '~icons/game-icons/sundial';
import { bootCalendar } from './state';

export default {
  id: 'kalender', area: 'welt', order: 50, title: 'Kalender & Wetter', tagline: 'Monde, Feste, Regen und Sturm', icon: Icon, phase: 5, status: 'bereit',
  view: () => import('./View'),
  kinds: ['calendar'],
  widgets: [{ id: 'zeit', title: 'Zeit & Wetter', icon: Dial, w: 4, h: 3, component: lazy(() => import('./ZeitWidget')) }],
  create: [{ kind: 'calendar', label: 'Kalender' }],
  seeds: [{ id: 'kalender', version: 1, load: async () => (await import('./presets')).presetEntities() }],
  boot: bootCalendar,
} satisfies ModuleManifest;
