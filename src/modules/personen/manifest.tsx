import { lazy } from 'react';
import { hasGenerator, registerGenerator } from '@/core/generate';
import type { ModuleManifest } from '@/core/registry';
import People from '~icons/game-icons/cowled';
import Dice from '~icons/game-icons/rolling-dices';
import Here from '~icons/game-icons/village';
import { listenLiving } from './living';

export default {
  id: 'personen', area: 'welt', order: 20, title: 'Personen', tagline: 'Motive, Geheimnisse, Beziehungen', icon: People, phase: 2, status: 'bereit',
  kinds: ['npc'], counts: ['npc'], view: () => import('./View'),
  widgets: [{ id: 'personen', title: 'Wer ist hier?', icon: Here, w: 5, h: 4, component: lazy(() => import('./Widget')) }],
  create: [{ kind: 'npc', label: 'Person' }],
  commands: [{ id: 'npc-zufall', label: 'Zufällige Person', hint: 'Name, Beruf, Wunsch, Geheimnis', icon: Dice, run: () => { location.hash = '#/m/personen?zufall=1'; } }],
  boot: () => {
    if (!hasGenerator('npc')) registerGenerator({ id: 'npc', title: 'Person', group: 'Personen', run: async (o) => (await import('./generator')).randomPerson(o) });
    if (!hasGenerator('name')) registerGenerator({ id: 'name', title: 'Name', group: 'Personen', run: async (o) => (await import('./names')).makeName(o).full });
    listenLiving();
  },
} satisfies ModuleManifest;
