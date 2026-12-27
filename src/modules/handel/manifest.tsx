import { lazy } from 'react';
import { on } from '@/core/bus';
import type { ModuleManifest } from '@/core/registry';
import { navigate } from '@/core/router';
import Anvil from '~icons/game-icons/anvil-impact';
import Icon from '~icons/game-icons/shop';
import Scales from '~icons/game-icons/scales';

export default {
  id: 'handel', area: 'welt', order: 70, title: 'Handel & Handwerk', tagline: 'Läden, Preise, Rezepte', icon: Icon, phase: 11, status: 'bereit',
  view: () => import('./View'),
  kinds: ['shop', 'recipe'], counts: ['shop'],
  create: [{ kind: 'shop', label: 'Laden' }, { kind: 'recipe', label: 'Rezept', init: { source: 'eigen' } }],
  commands: [
    { id: 'werkstatt', label: 'Werkstatt', hint: 'Herstellen, sammeln, Rezepte', icon: Anvil, run: () => navigate('m/handel?ansicht=werkstatt') },
    { id: 'kontor', label: 'Kontor', hint: 'Bankkonten, Schulden, Zinsen', icon: Scales, run: () => navigate('m/handel?ansicht=kontor') },
  ],
  widgets: [{ id: 'handel', title: 'Markt und Werkstatt', icon: Icon, w: 4, h: 3, component: lazy(() => import('./Widget')) }],
  seeds: [
    { id: 'handel-stoffe', version: 1, load: () => import('./vorrat').then((m) => m.stuffItems()) },
    { id: 'handel-rezepte', version: 1, load: () => import('./vorrat').then((m) => m.recipeSeeds()) },
  ],
  boot: () => { let once: Promise<unknown> | null = null; on('time.advanced', (p, msg) => { const days = Math.floor(p.time / 1440) - Math.floor(p.oldTime / 1440), c = msg.campaignId; if (days > 0 && c) void (once ??= import('./aktionen')).then((m: any) => m.newDays(c, days)); }); },
} satisfies ModuleManifest;
