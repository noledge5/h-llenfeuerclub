import Icon from '~icons/game-icons/combination-lock';
import type { ModuleManifest } from '@/core/registry';

export default {
  id: 'raetsel', area: 'planen', order: 50, title: 'Rätsel & Fallen', tagline: 'Schlösser, Runen, Druckplatten', icon: Icon, phase: 8, status: 'bereit',
  view: () => import('./View'),
  kinds: ['puzzle', 'trap'], counts: ['puzzle', 'trap'],
  create: [{ kind: 'puzzle', label: 'Rätsel', init: { name: 'Neues Rätsel' } }, { kind: 'trap', label: 'Falle', init: { name: 'Neue Falle' } }],
  seeds: [{ id: 'fallen', version: 1, load: () => import('./traps').then((m) => m.trapSeeds()) }],
} satisfies ModuleManifest;
