import { registerGenerator } from '@/core/generate';
import type { ModuleManifest } from '@/core/registry';
import Icon from '~icons/game-icons/meeple-king';

export default {
  id: 'figuren', area: 'erstellen', order: 50, title: 'Figuren', tagline: 'Helden und Token gestalten', icon: Icon, phase: 13, status: 'bereit',
  view: () => import('./View'),
  kinds: ['figure'], counts: ['figure'],
  create: [{ kind: 'figure', label: 'Figur' }],
  // generate('figur', { spezies: 'Elf', klasse: 'Magier' }) returns a design for <Figure design={...} />
  boot: () => {
    registerGenerator({ id: 'figur', title: 'Figur', group: 'Personen', run: async (o: any = {}) => (await import('./design')).randomFigure({ spezies: o.spezies ?? o.species, klasse: o.klasse ?? o.class, seed: o.seed }) });
    void import('./garderobe').then((m) => m.startWardrobe());
  },
} satisfies ModuleManifest;
