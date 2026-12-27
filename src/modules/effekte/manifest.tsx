import type { ModuleManifest } from '@/core/registry';
import Icon from '~icons/game-icons/fireball';

export default {
  id: 'effekte', area: 'erstellen', order: 70, title: 'Effekte', tagline: 'Feuerbälle, Blitze, Portale', icon: Icon, phase: 9, status: 'bereit',
  view: () => import('./View'),
  kinds: ['effect'], counts: ['effect'],
  create: [{ kind: 'effect', label: 'Effekt', init: { data: { steps: [{ type: 'ausbruch', delay: 0, duration: 700, size: 1.6, count: 40, form: 'glut', color: '#ff8a3c', color2: '#fff1c9' }], radius: 1.5, category: 'arkan' } } }],
  seeds: [{ id: 'effekte', version: 1, load: async () => (await import('./builtin')).seedEffects() }],
  // the beamer window has its own bus: hand effects over
  boot: () => { void import('./fx').then((m) => m.relayEffects()); },
} satisfies ModuleManifest;
