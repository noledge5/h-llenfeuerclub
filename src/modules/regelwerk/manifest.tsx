import { lazy } from 'react';
import type { ModuleManifest } from '@/core/registry';
import Icon from '~icons/game-icons/rule-book';
import Print from '~icons/lucide/printer';
import Stamp from '~icons/lucide/stamp';

const go = (path: string) => () => { location.hash = `#/m/regelwerk/${path}`; };

export default {
  id: 'regelwerk', area: 'bibliothek', order: 10, title: 'Regelwerk', tagline: 'Nachschlagen in Sekunden', icon: Icon, phase: 3, status: 'bereit',
  view: () => import('./View'),
  kinds: ['rule', 'condition'],
  counts: ['rule'],
  widgets: [{ id: 'regeln', title: 'Regeln', icon: Icon, w: 4, h: 5, component: lazy(() => import('./Widget')) }],
  create: [
    { kind: 'rule', label: 'Hausregel', init: { visibility: 'players', data: { house: true, mode: 'neu', category: 'grundlagen', short: '', text2024: '', related: [], keywords: [] } } },
    { kind: 'condition', label: 'Eigener Zustand', init: { visibility: 'players', data: { color: '#b9a1ff', icon: 'augen', text: '', duration: { end: 'runden', rounds: 1 } } } },
  ],
  commands: [
    { id: 'regeln-zustaende', label: 'Spickzettel Zustände drucken', hint: 'Regelwerk', icon: Print, run: go('blatt-zustaende') },
    { id: 'regeln-kampf', label: 'Spickzettel Kampf drucken', hint: 'Regelwerk', icon: Print, run: go('blatt-kampf') },
    { id: 'regeln-haus', label: 'Hausregeln öffnen', hint: 'Regelwerk', icon: Stamp, run: go('hausregeln') },
  ],
  seeds: [{ id: 'regelwerk', version: 1, load: async () => (await import('./seeds')).loadRules() }],
} satisfies ModuleManifest;
