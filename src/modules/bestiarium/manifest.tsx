import { lazy } from 'react';
import Dragon from '~icons/game-icons/dragon-head';
import Tome from '~icons/game-icons/spell-book';
import { registerGenerator } from '@/core/generate';
import type { ModuleManifest } from '@/core/registry';
import { navigate } from '@/core/router';

export default {
  id: 'bestiarium', area: 'erstellen', order: 20, phase: 7, status: 'bereit',
  title: 'Bestiarium', tagline: 'Monster suchen, bauen, skalieren', icon: Dragon,
  view: () => import('./View'),
  kinds: ['monster'],
  counts: ['monster'],
  create: [{ kind: 'monster', label: 'Monster', init: { data: { type: 'Monstrosität' } } }],
  widgets: [{ id: 'monsterkarten', title: 'Monsterkarten', icon: Tome, w: 4, h: 6, component: lazy(() => import('./Cards')) }],
  commands: [
    { id: 'monster-suchen', label: 'Bestiarium öffnen', icon: Dragon, run: () => navigate('m/bestiarium') },
    { id: 'monster-zufall', label: 'Zufallsmonster erschaffen', icon: Dragon, run: () => navigate('m/bestiarium?neu=zufall') },
    { id: 'monster-einlesen', label: 'Statblock einfügen', icon: Tome, run: () => navigate('m/bestiarium?neu=text') },
  ],
  seeds: [{ id: 'bestiarium-srd', version: 2, load: () => import('./seed').then((m) => m.srdMonsters()) }],
  fullscreen: true,
  boot: () => registerGenerator({ id: 'monster', title: 'Monster', group: 'Kreaturen', run: async (o) => (await import('./generator')).generateMonster(o) }),
} satisfies ModuleManifest;
