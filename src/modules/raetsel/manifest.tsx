import Icon from '~icons/game-icons/combination-lock';
import type { ModuleManifest } from '@/core/registry';
import { bootKneipe } from './kneipe/uhr';

export default {
  id: 'raetsel', area: 'planen', order: 50, title: 'Rätsel & Fallen', tagline: 'Schlösser, Fallen, Kneipenspiele', icon: Icon, phase: 8, status: 'bereit',
  view: () => import('./View'),
  kinds: ['puzzle', 'trap'], counts: ['puzzle', 'trap'],
  create: [{ kind: 'puzzle', label: 'Rätsel', init: { name: 'Neues Rätsel' } }, { kind: 'trap', label: 'Falle', init: { name: 'Neue Falle' } }],
  boot: bootKneipe,
  seeds: [{ id: 'fallen', version: 1, load: () => import('./traps').then((m) => m.trapSeeds()) }],
} satisfies ModuleManifest;
