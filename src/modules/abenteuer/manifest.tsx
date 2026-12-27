import { lazy } from 'react';
import type { ModuleManifest } from '@/core/registry';
import Story from '~icons/game-icons/scroll-quill';
import Curtain from '~icons/game-icons/theater-curtains';
import Mask from '~icons/game-icons/drama-masks';
import { listen } from './boot';

export default {
  id: 'abenteuer', area: 'planen', order: 10, phase: 2, status: 'bereit', fullscreen: true,
  title: 'Abenteuer', tagline: 'Szenen verzweigen und inszenieren', icon: Story,
  kinds: ['adventure', 'scene'], counts: ['adventure', 'scene'],
  view: () => import('./View'),
  widgets: [
    { id: 'weiter', title: 'Weiter in der Geschichte', icon: Curtain, w: 5, h: 4, component: lazy(() => import('./Widgets').then((m) => ({ default: m.NextScene }))) },
    { id: 'szenennotizen', title: 'Szene am Tisch', icon: Mask, w: 5, h: 5, component: lazy(() => import('./Widgets').then((m) => ({ default: m.SceneNotes }))), where: ['schirm'] },
  ],
  create: [{ kind: 'adventure', label: 'Abenteuer' }, { kind: 'scene', label: 'Szene' }],
  commands: [{ id: 'abenteuer-vorlage', label: 'Abenteuer aus Vorlage', hint: 'Dorf in Not, Krimi, Dungeon …', icon: Story, run: () => { location.hash = '#/m/abenteuer?neu=1'; } }],
  boot: listen,
} satisfies ModuleManifest;
