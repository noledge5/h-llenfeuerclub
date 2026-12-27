import { lazy } from 'react';
import Feat from '~icons/game-icons/laurel-crown';
import Tome from '~icons/game-icons/spell-book';
import { on } from '@/core/bus';
import type { ModuleManifest } from '@/core/registry';
import { navigate } from '@/core/router';

export default {
  id: 'zauber', area: 'erstellen', order: 40, phase: 7, status: 'bereit',
  title: 'Zauber', tagline: 'Grimoire und eigene Magie', icon: Tome,
  view: () => import('./View'),
  kinds: ['spell', 'feature'],
  counts: ['spell'],
  create: [{ kind: 'spell', label: 'Zauber', init: { source: 'eigen' } }, { kind: 'feature', label: 'Fähigkeit', init: { source: 'eigen' } }],
  commands: [
    { id: 'zauber-suchen', label: 'Grimoire öffnen', icon: Tome, run: () => navigate('m/zauber') },
    { id: 'faehigkeiten', label: 'Eigene Fähigkeiten', icon: Feat, run: () => navigate('m/zauber?liste=faehigkeiten') },
  ],
  widgets: [{ id: 'zauberkarten', title: 'Zauber nachschlagen', icon: Tome, w: 4, h: 6, component: lazy(() => import('./Widget')) }],
  seeds: [{ id: 'zauber-srd', version: 1, load: () => import('./seed').then((m) => m.srdSpells()) }],
  fullscreen: true,
  // abilities regain their uses with rests, days and rounds
  boot: () => { for (const type of ['rest.short', 'rest.long', 'time.day', 'combat.round', 'combat.ended'] as const) on(type, (_p, msg) => { void import('./uses').then((m) => m.refill(type, msg.campaignId)); }); },
} satisfies ModuleManifest;
