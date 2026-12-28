import { lazy } from 'react';
import { on } from '@/core/bus';
import type { ModuleManifest } from '@/core/registry';
import Icon from '~icons/game-icons/medieval-village-01';

export default {
  id: 'zwischenzeit', area: 'welt', order: 90, title: 'Zwischenzeit', tagline: 'Training, Arbeit, Unfug, Steckbriefe', icon: Icon, phase: 11, status: 'bereit',
  view: () => import('./View'),
  kinds: ['warrant'], counts: ['warrant'],
  create: [{ kind: 'warrant', label: 'Steckbrief' }],
  widgets: [{ id: 'steckbriefe', title: 'Steckbriefe', icon: Icon, w: 4, h: 3, component: lazy(() => import('./Widget')) }],
  boot: () => { let once: Promise<any> | null = null; on('time.advanced', (p, msg) => { const days = Math.floor(p.time / 1440) - Math.floor(p.oldTime / 1440), c = msg.campaignId; if (days > 0 && c) void (once ??= import('./aktionen')).then((m) => m.newDays(c, days)); }); },
} satisfies ModuleManifest;
