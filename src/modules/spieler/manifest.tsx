import { lazy } from 'react';
import Table from '~icons/game-icons/round-table';
import Screen from '~icons/lucide/projector';
import type { ModuleManifest } from '@/core/registry';
import { openPlayerWindow } from '@/core/stage';
import { toast } from '@/core/store';
import { bootSpieler } from './boot';

export const openBeamer = () => { if (!openPlayerWindow()) toast('Der Browser hat das Fenster blockiert. Erlaube Pop-ups für diese Seite, dann klappt es.', { tone: 'warnung' }); };

export default {
  id: 'spieler', area: 'spielen', order: 60, title: 'Spieler', tagline: 'Einladen, zuweisen, zeigen', icon: Table, phase: 6, status: 'bereit',
  view: () => import('./SpielerView'),
  widgets: [{ id: 'runde', title: 'Die Runde', icon: Table, w: 3, h: 3, component: lazy(() => import('./RundeWidget')) }],
  commands: [{ id: 'spieler.beamer', label: 'Beamer öffnen', hint: 'Spielerfenster für den zweiten Bildschirm', icon: Screen, run: openBeamer }],
  global: lazy(() => import('./Leitung')),
  boot: bootSpieler,
} satisfies ModuleManifest;
