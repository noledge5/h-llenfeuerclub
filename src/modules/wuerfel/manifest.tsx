import { lazy } from 'react';
import D20 from '~icons/game-icons/dice-twenty-faces-twenty';
import Dices from '~icons/game-icons/rolling-dices';
import type { ModuleManifest } from '@/core/registry';
import { openTray, quickRoll } from './state';
import './types';

export default {
  id: 'wuerfel', area: 'spielen', order: 40, phase: 3, status: 'bereit',
  title: 'Würfel', tagline: 'Rollende 3D-Würfel und Makros', icon: Dices,
  view: () => import('./View'),
  kinds: ['dicepreset'],
  counts: ['dicepreset'],
  create: [{ kind: 'dicepreset', label: 'Würfelmakro', init: { data: { formula: '1d20', color: '#ff8a3c' } } }],
  widgets: [{ id: 'schnellwuerfel', title: 'Schnellwürfel', icon: D20, w: 4, h: 3, component: lazy(() => import('./QuickWidget')) }],
  commands: [
    { id: 'wuerfel-oeffnen', label: 'Würfelschale öffnen', hint: 'R', icon: Dices, run: () => openTray(true) },
    { id: 'wuerfel-w20', label: 'W20 würfeln', icon: D20, run: () => quickRoll('1d20') },
    { id: 'wuerfel-w100', label: 'W100 würfeln', icon: Dices, run: () => quickRoll('1d100') },
  ],
  seeds: [{ id: 'wuerfel-makros', version: 1, load: () => import('./seeds').then((m) => m.presets()) }],
  global: lazy(() => import('./Global')),
} satisfies ModuleManifest;

