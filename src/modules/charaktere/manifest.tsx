import { lazy } from 'react';
import Icon from '~icons/game-icons/visored-helm';
import Craft from '~icons/game-icons/divided-spiral';
import Party from '~icons/game-icons/swords-emblem';
import type { ModuleManifest } from '@/core/registry';
import { navigate } from '@/core/router';
import { boot } from './boot';

export default {
  id: 'charaktere', area: 'erstellen', order: 10, title: 'Charakterbögen', tagline: 'Erschaffen, rechnen, aufsteigen', icon: Icon, phase: 3, status: 'bereit',
  view: () => import('./View'),
  kinds: ['character', 'class', 'species', 'background', 'feat'],
  counts: ['character'],
  widgets: [{ id: 'gruppe', title: 'Gruppe', icon: Party, w: 5, h: 4, component: lazy(() => import('./Gruppe')) }],
  commands: [{ id: 'charakter-neu', label: 'Charakter erschaffen', hint: 'Geführt in wenigen Schritten', icon: Icon, run: () => navigate('m/charaktere?neu=1') }, { id: 'eigene-regeln', label: 'Eigene Klasse, Spezies oder Talent bauen', hint: 'Werkstatt für Hausregeln', icon: Craft, run: () => navigate('m/charaktere?ansicht=eigen') }],
  seeds: [{ id: 'charakterregeln', version: 1, load: async () => (await import('./seeds')).rulesSeed() }],
  boot,
} satisfies ModuleManifest;
