import { lazy } from 'react';
import { navigate } from '@/core/router';
import type { ModuleManifest } from '@/core/registry';
import Icon from '~icons/game-icons/crystal-ball';
import { GENERATORS } from './meta';
import { registerAll } from './run';

export default {
  id: 'generatoren', area: 'bibliothek', order: 20, title: 'Zufall', tagline: 'Namen, Tavernen, Gerüchte, Schätze', icon: Icon, phase: 8, status: 'bereit',
  view: () => import('./View'),
  kinds: ['table'], counts: ['table'],
  create: [{ kind: 'table', label: 'Zufallstabelle', init: { name: 'Neue Zufallstabelle' } }],
  widgets: [{ id: 'zufallstabelle', title: 'Zufall', icon: Icon, w: 4, h: 4, component: lazy(() => import('./Widget')) }],
  commands: GENERATORS.map((g) => ({ id: `zufall-${g.id}`, label: `${g.title} auswürfeln`, hint: 'Zufall', icon: Icon, run: () => navigate(`m/generatoren?g=${g.id}`) })),
  boot: registerAll,
} satisfies ModuleManifest;
