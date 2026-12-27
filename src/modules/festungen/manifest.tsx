import { lazy } from 'react';
import { on } from '@/core/bus';
import type { ModuleManifest } from '@/core/registry';
import Icon from '~icons/game-icons/castle';

export default {
  id: 'festungen', area: 'welt', order: 80, title: 'Festungen & Reiche', tagline: 'Burgen, Armeen, Diplomatie', icon: Icon, phase: 11, status: 'bereit',
  view: () => import('./View'),
  kinds: ['stronghold'], counts: ['stronghold'],
  create: [{ kind: 'stronghold', label: 'Festung' }],
  widgets: [{ id: 'festungen', title: 'Festung', icon: Icon, w: 4, h: 3, component: lazy(() => import('./Widget')) }],
  boot: () => { let once: Promise<any> | null = null; on('time.advanced', (p, msg) => { const days = Math.floor(p.time / 1440) - Math.floor(p.oldTime / 1440), c = msg.campaignId; if (days > 0 && c) void (once ??= import('./aktionen')).then((m) => m.newDays(c, days)); }); },
} satisfies ModuleManifest;
