import { lazy } from 'react';
import { on } from '@/core/bus';
import type { ModuleManifest } from '@/core/registry';
import Icon from '~icons/game-icons/galleon';

export default {
  id: 'schiffe', area: 'welt', order: 65, title: 'Schiffe & Wagen', tagline: 'Auf See, am Himmel, auf der Straße', icon: Icon, phase: 11, status: 'bereit',
  view: () => import('./View'),
  kinds: ['ship'], counts: ['ship'],
  create: [{ kind: 'ship', label: 'Schiff oder Wagen' }],
  widgets: [{ id: 'schiff', title: 'Unser Schiff', icon: Icon, w: 6, h: 4, component: lazy(() => import('./Widget')) }],
  boot: () => { let once: Promise<any> | null = null; on('time.advanced', (p, msg) => { const days = Math.floor(p.time / 1440) - Math.floor(p.oldTime / 1440), c = msg.campaignId; if (days > 0 && c) void (once ??= import('./aktionen')).then((m) => m.newDays(c, days)); }); },
} satisfies ModuleManifest;
