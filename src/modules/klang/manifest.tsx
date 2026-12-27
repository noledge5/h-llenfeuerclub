import { lazy } from 'react';
import Off from '~icons/lucide/volume-x';
import Notes from '~icons/game-icons/musical-notes';
import type { ModuleManifest } from '@/core/registry';
import { registerSoundEngine } from '@/core/sound';
import { engine, install } from './engine';
import { listen } from './reactions';
import './types';

export default {
  id: 'klang', area: 'spielen', order: 50, phase: 9, status: 'bereit',
  title: 'Musik & Klang', tagline: 'Stimmung auf Knopfdruck', icon: Notes,
  view: () => import('./View'),
  kinds: ['playlist', 'sound'], counts: ['playlist', 'sound'],
  create: [{ kind: 'playlist', label: 'Playlist' }],
  widgets: [{ id: 'musik', title: 'Musik', icon: Notes, w: 4, h: 3, component: lazy(() => import('./Widget')) }],
  commands: [{ id: 'klang-aus', label: 'Musik und Klang ausblenden', icon: Off, run: () => engine.stopAll() }],
  global: lazy(() => import('./Mini')),
  boot: () => { registerSoundEngine(engine); install(); listen(); },
} satisfies ModuleManifest;
